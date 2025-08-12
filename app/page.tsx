'use client';

import { useState, useEffect } from 'react';
import { Trash2, Edit, Save, X, Plus, User } from 'lucide-react';
import { supabase } from '../lib/supabase';

// Type definitions
interface Employee {
  id: number;
  name: string;
  employee_id: string;
  address: string;
  phone_no: string;
}

interface EmployeeFormData {
  name: string;
  employee_id: string;
  address: string;
  phone_no: string;
}

interface EmployeeEditData extends Partial<Omit<Employee, 'id' | 'created_at'>> { }

// Database error type
interface SupabaseError {
  message: string;
  code?: string;
}

export default function Home(): JSX.Element {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [formData, setFormData] = useState<EmployeeFormData>({
    name: '',
    employee_id: '',
    address: '',
    phone_no: ''
  });
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editData, setEditData] = useState<EmployeeEditData>({});
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string>('');
  const [success, setSuccess] = useState<string>('');

  // Fetch employees on component mount
  useEffect(() => {
    fetchEmployees();
  }, []);

  // Fetch all employees from Supabase
  const fetchEmployees = async (): Promise<void> => {
    setLoading(true);
    setError('');

    try {
      const { data, error } = await supabase
        .from('employees')
        .select('*')

      if (error) {
        throw error;
      }

      setEmployees(data || []);
    } catch (err) {
      const error = err as SupabaseError;
      setError(`Failed to fetch employees: ${error.message}`);
      console.error('Error fetching employees:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>): void => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
    // Clear error when user starts typing
    if (error) setError('');
  };

  const handleEditInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>): void => {
    const { name, value } = e.target;
    setEditData(prev => ({
      ...prev,
      [name]: value
    }));
    // Clear error when user starts typing
    if (error) setError('');
  };

  const validateForm = (data: EmployeeFormData | EmployeeEditData): string | null => {
    if (!data.name?.trim()) return 'Name is required';
    if (!data.employee_id?.trim()) return 'Employee ID is required';
    if (!data.address?.trim()) return 'Address is required';
    if (!data.phone_no?.trim()) return 'Phone number is required';

    // Validate phone number format (more flexible)
    const phoneRegex = /^[\+]?[\d\s\-\(\)]{10,}$/;
    if (!phoneRegex.test(data.phone_no.trim())) {
      return 'Please enter a valid phone number (at least 10 digits)';
    }

    // Validate employee ID format (alphanumeric, 3-20 characters)
    const empIdRegex = /^[A-Za-z0-9]{3,20}$/;
    if (!empIdRegex.test(data.employee_id.trim())) {
      return 'Employee ID must be 3-20 alphanumeric characters';
    }

    return null;
  };

  // Add new employee
  const handleSubmit = async (): Promise<void> => {
    const validationError = validateForm(formData);
    if (validationError) {
      setError(validationError);
      return;
    }

    setLoading(true);
    setError('');
    setSuccess('');

    try {
      // Check for duplicate employee ID
      const { data: existingEmployee } = await supabase
        .from('employees')
        .select('id')
        .eq('employee_id', formData.employee_id)
        .single();

      if (existingEmployee) {
        setError('Employee ID already exists. Please use a different ID.');
        return;
      }

      // Insert new employee
      const { data, error } = await supabase
        .from('employees')
        .insert([formData])
        .select()
        .single();

      if (error) {
        throw error;
      }

      // Add to local state
      setEmployees(prev => [data, ...prev]);
      setFormData({ name: '', employee_id: '', address: '', phone_no: '' });
      setSuccess('Employee added successfully!');

      // Clear success message after 3 seconds
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      const error = err as SupabaseError;
      if (error.code === '23505') {
        setError('Employee ID already exists. Please use a different ID.');
      } else {
        setError(`Failed to add employee: ${error.message}`);
      }
      console.error('Error adding employee:', error);
    } finally {
      setLoading(false);
    }
  };

  // Start editing an employee
  const handleEdit = (employee: Employee): void => {
    setEditingId(employee.id);
    setEditData({
      name: employee.name,
      employee_id: employee.employee_id,
      address: employee.address,
      phone_no: employee.phone_no
    });
    setError('');
  };

  // Save edited employee
  const handleSaveEdit = async (id: number): Promise<void> => {
    const validationError = validateForm(editData as EmployeeFormData);
    if (validationError) {
      setError(validationError);
      return;
    }

    setLoading(true);
    setError('');
    setSuccess('');

    try {
      // Check for duplicate employee ID (excluding current employee)
      const { data: existingEmployee } = await supabase
        .from('employees')
        .select('id')
        .eq('employee_id', editData.employee_id!)
        .neq('id', id)
        .single();

      if (existingEmployee) {
        setError('Employee ID already exists. Please use a different ID.');
        return;
      }

      // Update employee
      const { data, error } = await supabase
        .from('employees')
        .update(editData)
        .eq('id', id)
        .select()
        .single();

      if (error) {
        throw error;
      }

      // Update local state
      setEmployees(prev => prev.map(emp =>
        emp.id === id ? data : emp
      ));

      setEditingId(null);
      setEditData({});
      setSuccess('Employee updated successfully!');

      // Clear success message after 3 seconds
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      const error = err as SupabaseError;
      if (error.code === '23505') {
        setError('Employee ID already exists. Please use a different ID.');
      } else {
        setError(`Failed to update employee: ${error.message}`);
      }
      console.error('Error updating employee:', error);
    } finally {
      setLoading(false);
    }
  };

  // Delete employee
  const handleDelete = async (id: number): Promise<void> => {
    if (!window.confirm('Are you sure you want to delete this employee? This action cannot be undone.')) {
      return;
    }

    setLoading(true);
    setError('');
    setSuccess('');

    try {
      const { error } = await supabase
        .from('employees')
        .delete()
        .eq('id', id);

      if (error) {
        throw error;
      }

      // Remove from local state
      setEmployees(prev => prev.filter(emp => emp.id !== id));
      setSuccess('Employee deleted successfully!');

      // Clear success message after 3 seconds
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      const error = err as SupabaseError;
      setError(`Failed to delete employee: ${error.message}`);
      console.error('Error deleting employee:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCancelEdit = (): void => {
    setEditingId(null);
    setEditData({});
    setError('');
  };

  // Format date for display
  const formatDate = (dateString: string): string => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-4">
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-gray-800 mb-2 flex items-center justify-center gap-3">
            <User className="w-10 h-10 text-indigo-600" />
            Employee Management System
          </h1>
          <p className="text-gray-600">Manage your employees with ease using Supabase</p>
        </div>

        {/* Success/Error Messages */}
        {success && (
          <div className="mb-6 p-4 bg-green-100 border border-green-400 text-green-700 rounded-lg shadow-sm">
            <div className="flex items-center">
              <div className="w-4 h-4 bg-green-500 rounded-full mr-3"></div>
              {success}
            </div>
          </div>
        )}
        {error && (
          <div className="mb-6 p-4 bg-red-100 border border-red-400 text-red-700 rounded-lg shadow-sm">
            <div className="flex items-center">
              <div className="w-4 h-4 bg-red-500 rounded-full mr-3"></div>
              {error}
            </div>
          </div>
        )}

        <div className="grid lg:grid-cols-2 gap-8">
          {/* Left Side - Add Employee Form */}
          <div className="bg-white rounded-xl shadow-lg p-6">
            <h2 className="text-2xl font-bold text-gray-800 mb-6 flex items-center gap-2">
              <Plus className="w-6 h-6 text-indigo-600" />
              Add New Employee
            </h2>

            <div className="space-y-4">
              <div>
                <label htmlFor="name" className="block text-sm font-medium text-gray-700 mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  id="name"
                  name="name"
                  value={formData.name}
                  onChange={handleInputChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-colors"
                  placeholder="Enter full name"
                  disabled={loading}
                />
              </div>

              <div>
                <label htmlFor="employee_id" className="block text-sm font-medium text-gray-700 mb-1">
                  Employee ID *
                </label>
                <input
                  type="text"
                  id="employee_id"
                  name="employee_id"
                  value={formData.employee_id}
                  onChange={handleInputChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-colors"
                  placeholder="e.g., EMP001"
                  disabled={loading}
                />
                <p className="text-xs text-gray-500 mt-1">3-20 alphanumeric characters</p>
              </div>

              <div>
                <label htmlFor="address" className="block text-sm font-medium text-gray-700 mb-1">
                  Address *
                </label>
                <textarea
                  id="address"
                  name="address"
                  value={formData.address}
                  onChange={handleInputChange}
                  rows={3}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-colors resize-vertical"
                  placeholder="Enter complete address"
                  disabled={loading}
                />
              </div>

              <div>
                <label htmlFor="phone_no" className="block text-sm font-medium text-gray-700 mb-1">
                  Phone Number *
                </label>
                <input
                  type="tel"
                  id="phone_no"
                  name="phone_no"
                  value={formData.phone_no}
                  onChange={handleInputChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-colors"
                  placeholder="e.g., +1234567890"
                  disabled={loading}
                />
                <p className="text-xs text-gray-500 mt-1">Include country code for better formatting</p>
              </div>

              <button
                type="button"
                onClick={handleSubmit}
                disabled={loading}
                className="w-full bg-indigo-600 text-white py-3 px-4 rounded-md hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-200 font-medium"
              >
                {loading ? (
                  <div className="flex items-center justify-center gap-2">
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    Processing...
                  </div>
                ) : (
                  'Add Employee'
                )}
              </button>
            </div>
          </div>

          {/* Right Side - Employee List */}
          <div className="bg-white rounded-xl shadow-lg p-6">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-2xl font-bold text-gray-800">
                Employee List
              </h2>
              <div className="flex items-center gap-2">
                <span className="bg-indigo-100 text-indigo-800 px-3 py-1 rounded-full text-sm font-medium">
                  {employees.length} employee{employees.length !== 1 ? 's' : ''}
                </span>
                <button
                  onClick={fetchEmployees}
                  disabled={loading}
                  className="p-2 text-gray-600 hover:text-indigo-600 hover:bg-indigo-50 rounded-md transition-colors"
                  title="Refresh list"
                >
                  <svg className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                  </svg>
                </button>
              </div>
            </div>

            {loading && employees.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12">
                <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin mb-4"></div>
                <p className="text-gray-500">Loading employees...</p>
              </div>
            ) : employees.length === 0 ? (
              <div className="text-center py-12 text-gray-500">
                <User className="w-16 h-16 mx-auto mb-4 text-gray-300" />
                <p className="text-lg mb-2">No employees found</p>
                <p className="text-sm">Add your first employee using the form on the left!</p>
              </div>
            ) : (
              <div className="space-y-4 max-h-[500px] overflow-y-auto pr-2">
                {employees.map((employee: Employee) => (
                  <div
                    key={employee.id}
                    className="border border-gray-200 rounded-lg p-4 hover:shadow-md transition-all duration-200 bg-gray-50"
                  >
                    {editingId === employee.id ? (
                      <div className="space-y-3">
                        <input
                          type="text"
                          name="name"
                          value={editData.name || ''}
                          onChange={handleEditInputChange}
                          className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-indigo-500"
                          placeholder="Name"
                          disabled={loading}
                        />
                        <input
                          type="text"
                          name="employee_id"
                          value={editData.employee_id || ''}
                          onChange={handleEditInputChange}
                          className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-indigo-500"
                          placeholder="Employee ID"
                          disabled={loading}
                        />
                        <textarea
                          name="address"
                          value={editData.address || ''}
                          onChange={handleEditInputChange}
                          className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-indigo-500 resize-vertical"
                          placeholder="Address"
                          rows={2}
                          disabled={loading}
                        />
                        <input
                          type="tel"
                          name="phone_no"
                          value={editData.phone_no || ''}
                          onChange={handleEditInputChange}
                          className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-indigo-500"
                          placeholder="Phone Number"
                          disabled={loading}
                        />
                        <div className="flex gap-2">
                          <button
                            onClick={() => handleSaveEdit(employee.id)}
                            disabled={loading}
                            className="px-3 py-2 bg-green-600 text-white rounded hover:bg-green-700 disabled:opacity-50 flex items-center gap-1 text-sm font-medium transition-colors"
                          >
                            <Save className="w-3 h-3" />
                            Save
                          </button>
                          <button
                            onClick={handleCancelEdit}
                            disabled={loading}
                            className="px-3 py-2 bg-gray-600 text-white rounded hover:bg-gray-700 flex items-center gap-1 text-sm font-medium transition-colors"
                          >
                            <X className="w-3 h-3" />
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div>
                        <div className="flex justify-between items-start mb-3">
                          <div className="flex-1">
                            <h3 className="font-semibold text-lg text-gray-800">{employee.name}</h3>
                            <p className="text-sm text-gray-600 font-mono bg-white px-2 py-1 rounded inline-block border">
                              ID: {employee.employee_id}
                            </p>
                          </div>
                          <div className="flex gap-2">
                            <button
                              onClick={() => handleEdit(employee)}
                              disabled={loading || editingId !== null}
                              className="p-2 text-indigo-600 hover:bg-indigo-100 rounded transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
                              title="Edit employee"
                            >
                              <Edit className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleDelete(employee.id)}
                              disabled={loading || editingId !== null}
                              className="p-2 text-red-600 hover:bg-red-100 rounded transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
                              title="Delete employee"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                        <div className="text-sm text-gray-600 space-y-1">
                          <p><span className="font-medium text-gray-800">Address:</span> {employee.address}</p>
                          <p><span className="font-medium text-gray-800">Phone:</span> {employee.phone_no}</p>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}